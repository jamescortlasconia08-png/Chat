import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

function buildCorsHeaders(req: Request): HeadersInit {
  const configuredOrigin = Deno.env.get('ALLOWED_ORIGIN')?.trim();
  const requestOrigin = req.headers.get('origin') ?? '';
  const allowOrigin = configuredOrigin || requestOrigin || 'http://localhost:3000';

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

function jsonResponse(req: Request, status: number, payload: Record<string, unknown>): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...buildCorsHeaders(req),
      'Content-Type': 'application/json',
    },
  });
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_PATTERN = /^[a-z0-9._-]{3,32}$/;

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildCorsHeaders(req) });
  }

  if (req.method !== 'POST') {
    return jsonResponse(req, 405, { error: 'Method not allowed. Use POST.' });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse(req, 500, {
      error: 'Server configuration missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.',
    });
  }

  // Extract caller JWT from Authorization header
  const authHeader = req.headers.get('Authorization') ?? '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!token) {
    return jsonResponse(req, 401, { error: 'Missing Authorization bearer token.' });
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  // 1. Verify caller identity server-side
  const { data: callerAuth, error: callerAuthError } = await supabaseAdmin.auth.getUser(token);
  if (callerAuthError || !callerAuth?.user) {
    return jsonResponse(req, 401, { error: 'Invalid or expired session token.' });
  }

  // 2. Verify caller holds the 'admin' role in public.profiles
  const { data: callerProfile, error: callerProfileError } = await supabaseAdmin
    .from('profiles')
    .select('id, role')
    .eq('id', callerAuth.user.id)
    .single();

  if (callerProfileError || !callerProfile || callerProfile.role !== 'admin') {
    return jsonResponse(req, 403, { error: 'Forbidden. Only administrators can create accounts.' });
  }

  // 3. Parse and validate input payload
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return jsonResponse(req, 400, { error: 'Invalid JSON request body.' });
  }

  const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const rawUsername = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
  const username = rawUsername.length > 0 ? rawUsername : null;
  const password = typeof body.password === 'string' ? body.password : '';

  if (fullName.length < 2 || fullName.length > 120) {
    return jsonResponse(req, 400, { error: 'Full name must be between 2 and 120 characters.' });
  }

  if (!EMAIL_PATTERN.test(email)) {
    return jsonResponse(req, 400, { error: 'Please provide a valid email address.' });
  }

  if (username !== null && !USERNAME_PATTERN.test(username)) {
    return jsonResponse(req, 400, {
      error: 'Username must be 3–32 characters using lowercase letters, numbers, dots, underscores, or hyphens.',
    });
  }

  if (password.length < 8) {
    return jsonResponse(req, 400, { error: 'Password must be at least 8 characters long.' });
  }

  // 4. Pre-check username uniqueness if supplied
  if (username !== null) {
    const { data: existingUsername } = await supabaseAdmin
      .from('profiles')
      .select('id')
      .ilike('username', username)
      .maybeSingle();

    if (existingUsername) {
      return jsonResponse(req, 409, { error: 'That username is already taken.' });
    }
  }

  // 5. Create Auth user using Supabase Admin API (does not affect caller session)
  const { data: createdAuth, error: createAuthError } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      full_name: fullName,
      username,
    },
  });

  if (createAuthError || !createdAuth?.user) {
    const msg = createAuthError?.message ?? 'Unable to create user account.';
    const status = msg.toLowerCase().includes('already') ? 409 : 400;
    return jsonResponse(req, status, { error: msg });
  }

  const newUserId = createdAuth.user.id;

  // 6. Upsert profile strictly with role = 'user' (never trust client-provided role)
  const { data: profile, error: profileError } = await supabaseAdmin
    .from('profiles')
    .upsert(
      {
        id: newUserId,
        full_name: fullName,
        email,
        username,
        role: 'user',
      },
      { onConflict: 'id' }
    )
    .select('id, full_name, email, username, role, created_at')
    .single();

  if (profileError || !profile) {
    // Roll back auth user to prevent orphaned records
    await supabaseAdmin.auth.admin.deleteUser(newUserId);
    return jsonResponse(req, 500, {
      error: profileError?.message ?? 'Failed to create user profile.',
    });
  }

  // 7. Create the private 1:1 conversation pairing the Admin and the new User
  const { data: conversation, error: conversationError } = await supabaseAdmin
    .from('conversations')
    .upsert(
      {
        admin_id: callerProfile.id,
        user_id: newUserId,
      },
      { onConflict: 'user_id' }
    )
    .select('id, admin_id, user_id, created_at')
    .single();

  if (conversationError) {
    return jsonResponse(req, 500, {
      error: conversationError.message ?? 'User created, but private conversation setup failed.',
    });
  }

  return jsonResponse(req, 201, {
    user: profile,
    conversation,
  });
});
