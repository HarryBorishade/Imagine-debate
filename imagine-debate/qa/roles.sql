create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create role authenticator login password 'qa-local-only';
grant anon, authenticated, service_role to authenticator;
create role qa_auth login password 'qa-local-only';
create schema auth authorization qa_auth;
alter role qa_auth set search_path to auth;
grant usage on schema public, auth to anon,authenticated,service_role;
alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
alter default privileges in schema public grant all on sequences to anon,authenticated,service_role;
-- Match Supabase's signed claims accessors. All JWTs in this network are synthetic.
create function auth.jwt() returns jsonb language sql stable as $$select nullif(current_setting('request.jwt.claims',true),'')::jsonb$$;
create function auth.uid() returns uuid language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claim.sub',true),''),auth.jwt()->>'sub')::uuid$$;
alter function auth.uid() owner to qa_auth;
alter function auth.jwt() owner to qa_auth;
