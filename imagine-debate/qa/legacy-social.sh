#!/bin/sh
set -eu
name="qa_social_$(date +%s)"
createdb -U postgres "$name"
psql -X -U postgres -v ON_ERROR_STOP=1 -d "$name" <<'SQL'
create schema auth;
grant usage on schema auth to authenticated,anon;
create table auth.users(id uuid primary key,email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
SQL
for f in /existing-tests/social-fixture.sql /migrations/20261120130000_private_friends_and_invites.sql /existing-tests/social-rls.sql; do
 psql -X -U postgres -v ON_ERROR_STOP=1 -d "$name" -f "$f"
done
echo "Original November social fixture passed in $name. December release uses the separate current-schema suite."
