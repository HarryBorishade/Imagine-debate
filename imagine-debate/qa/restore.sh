#!/bin/sh
set -eu
name="qa_restore_$(date +%s)"
archive="/tmp/${name}.backup"
pg_dump -U postgres -d postgres -Fc -f "$archive"
createdb -U postgres "$name"
# pg_cron can only be installed in the cluster's designated database.
# Keep the recovery job disabled and test the application data and grants.
pg_restore -l "$archive" | grep -vE 'EXTENSION (- )?pg_cron |TABLE DATA cron |SEQUENCE SET cron ' > "/tmp/${name}.list"
pg_restore --exit-on-error -U postgres -d "$name" -L "/tmp/${name}.list" "$archive"
fingerprint="select jsonb_build_array((select count(*) from auth.users),(select count(*) from public.debates),(select count(*) from public.messages),(select count(*) from public.reports),(select count(*) from public.social_blocks),(select sum(rating) from public.profiles),has_function_privilege('authenticated','public.apply_debate_result(text,uuid,uuid,text,text,boolean)','execute'),has_function_privilege('service_role','public.apply_debate_result(text,uuid,uuid,text,text,boolean)','execute'))"
src=$(psql -U postgres -d postgres -Atc "$fingerprint")
dst=$(psql -U postgres -d "$name" -Atc "$fingerprint")
echo "M03-C source=$src restored=$dst database=$name"
test "$src" = "$dst"
psql -X -U postgres -d "$name" -f /qa/catalogue.sql
