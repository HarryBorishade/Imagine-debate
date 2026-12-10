"""Map the test plan to captured observations. Run from imagine-debate."""
import csv
import json
from collections import Counter
from pathlib import Path

folder = Path('qa/results/20261210-local')
catalogue = json.loads((folder / 'catalogue.json').read_text(encoding='utf-8'))
manifest = json.loads((folder / 'source-manifest.json').read_text(encoding='utf-8'))
results = {}
for log in folder.glob('*.log'):
    for line in log.read_text(encoding='utf-8').splitlines():
        if not line.startswith('{'):
            continue
        data = json.loads(line)
        if 'id' in data and 'status' in data:
            results[log.stem, data['id']] = data

mapping = {}
def assign(ids, status, log, selector, actual, defect=''):
    for case_id in ids.split():
        mapping[case_id] = (status, log, selector, actual, defect)

assign('A01-U','PARTIAL','catalogue-1','H03-C','Judge denied signed-out and unrelated calls. Missing expired-session and identity mapper coverage.')
assign('A02-C','PASS','browser-3','A02-C/browser','Two synthetic signups and logins succeeded. catalogue-1 A02-C/api separately verified one profile, handle readback and unchanged initial rating.')
assign('A03-C','PASS','catalogue-1','A03-C','Owner got one profile, unrelated account zero, signed-out request HTTP 401.')
assign('A04-C','NOT RUN','','','Needs same-browser sign-out, account switch, Back and subscription observation.')
assign('A05-U','PASS','catalogue-1','A05-U','Handle length and character cases passed at the RPC boundary. Auth username stayed unchanged.')
assign('B01-U','PARTIAL','catalogue-1','B01-U/component','Explicit mode/ranking cases passed. Missing omitted input and UI transition assertions.')
assign('B02-C','PARTIAL','browser-3','B02-C/browser','Web creation reached a waiting lobby. Role fixture checks database privileges. Full per-entry comparison remains.')
assign('B03-C','PASS','restore-1','B03-C','Known first candidate collided and second allocated. catalogue-1 B03-C/moderation rejected disallowed topic and description with zero extra rooms. Filter is synchronous and local.')
assign('B04-C','PARTIAL','additional-cases','B04-C','Lookup preview had only id/status. Separate lookup and socket quotas observed. Reset windows and expired fixtures remain.')
assign('B05-C','PARTIAL','catalogue-1','B05-C','Only invitee could open. Unrelated socket denied, retryable while waiting, dismissed invite invalid. Started-invite scenario remains.')
assign('C01-U','PASS','engine','C01-U','Normal and reversed lobby admission, duplicate side choice and opposing choice conflict were exercised.')
assign('C02-C','PARTIAL','additional-cases','C02-C','Concurrent last-seat race admitted one guest, and persisted participant matched. Delayed third socket and broadcast check remain.')
assign('C03-C','PARTIAL','socket-retest','','Injected write error prevented activation and allowed retry. Zero-row response variant remains.')
assign('C04-C','PARTIAL','catalogue-1','C04-C','Both block directions denied preview and unrelated control preview passed. Prior verdict survived. Socket seat occupancy check remains.')
assign('D01-U','PASS','engine','D01-U','All 14 positions, wrong speaker at every turn, stage index and refusal after finish verified. Smoke Classic also passed with one explicit pass.')
assign('D02-U E03-U G03-C I05-C','BLOCKED','','','Expected outcome depends on unresolved deadline, disconnect or legacy policy. Existing non-boundary evidence is recorded separately.')
assign('D03-C','PARTIAL','engine','D03-C','Retry after acceptance and next legitimate turn wrote two rows. Deliberate transport acknowledgement loss remains.')
assign('D04-C','NOT RUN','','','Needs browser clock overrides, refresh and snapshot comparison.')
assign('E01-U E02-C','PASS','engine','E01-U/E02-C/timeout','Eight slots, adjacent speaker, question, pass, empty final timeout, two matching completion events and no rating movement. Full eight-message run in catalogue-1 smoke/exchange.')
assign('E04-C','NOT RUN','','','Needs unequal transcript readback and reload on both clients.')
assign('F01-U','FAIL','production-units','F01-U','Noncanonical text identifier maps to the same numeric transcript ID. Re-run the isolated adapter assertion.','QA-03')
assign('F02-C','PARTIAL','restore-1','F02-C','Occupied code caused allocation to move to a free one. Late delivery and independent instance history remain.')
assign('F03-U','PARTIAL','engine','F03-U','Empty and over-limit attempts added no rows. A Unicode multiline 100-word argument persisted. Empty-input feedback and 99-word live case remain.')
assign('F04-C','PARTIAL','socket-retest','','Timeout storage outage and retry preserved one row. Manual send fault remains.')
assign('F05-C','NOT RUN','','','Needs tied time fixture plus intermittent history failure and judge ordering comparison.')
assign('G01-U','NOT RUN','','','Needs controlled stale snapshot delivery and visible state comparison.')
assign('G02-C O03-U','PARTIAL','engine','G02-C/O03-U','Socket reconnect resumed speaker and active turn. No expiry after cancelled grace timer. Prior-message readback and interleaved stale callbacks remain.')
assign('G04-C','PASS','engine','G04-C','After hard restart committed message survived, active room was unavailable and no winner was recorded. Durable recovery is outside this pass.')
assign('H01-U','PASS','production-units','H01-U','Three accepted verdicts had corrected totals and six invalid inputs were rejected.')
assign('H02-U','PASS','faults','H02-U/tier','Clear case used one light model call. Close, low confidence and manual review each escalated once. Threshold edges in production-units.')
assign('H03-C','PASS','additional-cases','H03-C/incomplete','Incomplete transcript spent no mock provider calls. catalogue-1 H03-C covers signed-out, unrelated, waiting and cached participant/service requests.')
assign('H04-C','PASS','additional-cases','H04-C','Overlapping requests returned HTTP 409 and 200 with one model call, one persisted rating result and identical cached verdict.')
assign('H05-C','PASS','faults','H05-C','Synthetic quota, timeout and invalid response created no verdict or rating. A later successful retry finalized.')
assign('I01-U','PARTIAL','catalogue-1','smoke/forfeit','Ranked win and forfeit changed ratings, Open Exchange and safety closure left ratings unchanged. Full outcome matrix remains.')
assign('I02-C','NOT RUN','','','Needs stored-rank and participant consistency assertions at trusted result boundary.')
assign('I03-C','PARTIAL','additional-cases','I03-C','Three wins across three matches, including parallel calls and identical retries. Exact serial arithmetic for concurrent separate matches remains.')
assign('I04-C','FAIL','faults','I04-C','Rating write outage preserved verdict. Retry returned cached verdict and left rating unapplied.','QA-05')
assign('J01-C','PARTIAL','catalogue-1','J01-C/legacy-row','Pre-format fixture got Classic default. Representative production-like history and migration replay remain.')
assign('J02-C','PASS','catalogue-1','J02-C','Missing format defaults to Classic. Explicit null, unknown mode and ranked Open Exchange rejected. Valid rows persisted.')
assign('J03-C','PARTIAL','catalogue-1','J03-C','Participants read their two test transcripts. Signed-out and third account received none. Old permissive-policy drift test remains.')
assign('J04-C','PARTIAL','restore-1','privilege inventory','Trusted result and protected writes checked. Cleanup functions and scheduler absent in local checkout.')
assign('K01-U','PASS','catalogue-1','K01-U','Repeated request produced one relationship, requester could not accept, recipient declined and then accepted a new request.')
assign('K02-C','NOT RUN','','','Needs a deterministic barrier between block, invitation handling and start.')
assign('K03-C','FAIL','additional-cases','K03-C/hidden-block-label','Blocked-player list returned a handle after the blocked account disabled discovery.','QA-02')
assign('K04-C','PASS','catalogue-1','K04-C','Stored report survived mail failure and retained participant identities. Unrelated caller denied in additional-cases P02-U/component.')
assign('K05-C','PARTIAL','browser-3','K05-C/browser','Empty form disabled. Filled browser form reached thank-you route. Row/recipient and retry inspection remain.')
assign('L01-U L02-C','NOT RUN','','','Needs purpose-built result states or deferred/double-submit browser fixtures.')
assign('L03-C','PARTIAL','browser-3','L03-C/two-browser','Mobile flow reached the ready controls. This browser attempt hit the cookie banner. See browser-final for the retest.')
assign('L04-C','PARTIAL','catalogue-1','L04-C/api','Self-deletion removed test profile, invalidated user lookup and kept another account working. Cancel flow and deletion matrix remain.')
assign('M01-U M02-C','BLOCKED','restore-1','M02-C','Synthetic database has no scheduler, cleanup routines or approved retention boundary.')
assign('M03-C','PARTIAL','restore-1','M03-C','Restored database matched synthetic object counts, rating sum and effective result grants. Full Auth and two-client run against restored database not performed.')
assign('M04-C','N/A','','','Current build has no pause flag for new mode creation.')
assign('N01-U','PASS','production-units','N01-U','Both speakers, all four ordered transcript markers and format labels preserved in judge prompt.')
assign('N02-C','DEFERRED','','','Real-provider model fairness run deferred. Deterministic provider stubs cannot measure model bias.')
assign('N03-C','DEFERRED','','','Long judge saturation and queue rehearsal deferred to avoid extra load.')
assign('N04-C','NOT RUN','','','Cross-layer correlation and log redaction case remains.')
assign('O01-U','PASS','restore-1','O01-U','Seeded collision chose expected second code. Full synthetic keyspace returned allocation failure with zero row delta.')
assign('O02-U O04-U','NOT RUN','','','Needs explicit logical action ID and unknown-commit retry evidence.')
assign('P01-U','PASS','vectors','P01-U','Six ranked Elo examples and corresponding unranked controls matched expected ratings and counters.')
assign('P02-U','PARTIAL','additional-cases','P02-U/component','Actor/subject and short reason cases passed through the handler. Unknown category and browser text coverage remain.')
assign('P03-U','PARTIAL','catalogue-1','Q01-C','Exact search hid the opted-out handle. Separate blocked-list leak is tracked under K03-C.')
assign('P04-U','PASS','faults','P04-U','Failed store returned no success or notification. Failed notifier after save preserved the one report row.')
assign('Q01-C Q02-C','PASS','catalogue-1','','Exact opt-in lookup exposed only handle and user ID. Concurrent case-insensitive handle creation reserved one. Search 31 limited, with an independent control account.')
assign('Q03-C','PARTIAL','catalogue-1','K01-U','Request authorization and acceptance verified. Full quotas, unblock, direct access and cancel matrix remain.')
assign('Q04-C','PARTIAL','catalogue-1','Q04-C/current-variant','December behavior is atomic rollback with zero extra rooms. Older saved-room expectation is superseded. Manual UI refresh remains.')
assign('Q05-C','PARTIAL','catalogue-1','Q05-C/current-variant','December block ends active play with no rating change and removes relationship and invites. Unblock and no-restoration retest remain.')
assign('R01-U','FAIL','production-units','R01-U','101-word timed draft was truncated and accepted. Plan calls for consistent rejection.','QA-04')
assign('R02-C','PASS','engine','R02-C','Latest draft saved once, empty turn advanced, disallowed draft withheld and notified.')
assign('R03-C','PASS','socket-retest','','Injected timeout persistence failure preserved turn, then retry saved one draft and advanced once.')
assign('R04-U','PARTIAL','additional-cases','R04-U/component','Ten mode/timer combinations and invalid duration tested. Defaults and before-ready browser disclosure remain.')
assign('S01-C','PARTIAL','browser-3','S01-C','Observed script request only after consent, none after withdrawal/reload. Payload and route event audit remains.')
assign('S02-C','PARTIAL','browser-3','S02-C','Public routes and links loaded at 375 px. Configured support condition and full notices audit remain.')
assign('S03-C','PARTIAL','catalogue-1','S03-C/mail-sink','Stub captured notification on configured path. Mail outage preserved storage. Receiver inbox and missing-setting branch remain.')
assign('S04-C','NOT RUN','','','Needs records around the 30-day cutoff and browser/DB comparison. Dashboard copy includes an unverified fixed retention claim.')
assign('T01-C','PARTIAL','engine','D01-U','Normal ready paths started both modes. Lobby disconnect, double-ready and single-ready invariants need focused verification.')
assign('T02-C','BLOCKED','worker2-preflight','','Second backend failed startup because @socket.io/redis-adapter is absent. Two-worker capacity phase deferred.','QA-06')
assign('T03-C','PARTIAL','restore-1','privilege inventory','Browser role has no table write grants on messages, debates or profiles. Backend positive writes in engine log. Direct caller writes after restore remain.')
assign('T04-C','PARTIAL','catalogue-1','H03-C','Handler authentication checked across judge, report and delete. Gateway deployment verification remains outside Node adapter.')
assert set(mapping) == {c['id'] for c in catalogue}
final_browser = results.get(('browser-final','L03-C/two-browser'),{})
if final_browser:
    assign('L03-C','PARTIAL' if final_browser['status']=='PASS' else 'FAIL',
        'browser-final','L03-C/two-browser',
        'Both 375 px browser sessions finished Open Exchange via keyboard submission. Focus and announcement audit remains.'
        if final_browser['status']=='PASS' else 'Mobile flow assertion failed. See browser trace for exact failing step.')

entries = []
for case in catalogue:
    status, log, selector, actual, defect = mapping[case['id']]
    evidence = folder / (log + '.log')
    if log:
        content = evidence.read_text(encoding='utf-8').splitlines()
        started = json.loads(content[0])
        timestamp = started['start']
        command = ' '.join(started['command'])
    else:
        timestamp, command = '', ''
    entries.append({**case, 'layer':'unit' if case['id'].endswith('-U') else 'component',
        'revision':manifest['head']+' + working tree (source-manifest.json)', 'status':status,
        'actual':actual, 'command':command, 'timestamp_utc':timestamp, 'selector':selector,
        'evidence':evidence.name if log else '', 'defect':defect,
        'retest':('Repeat the logged command on fresh fixtures. See REPORT.md for scope.' if log else case['run'])})
(folder / 'ledger.json').write_text(json.dumps(entries, indent=2, ensure_ascii=False), encoding='utf-8')
with (folder / 'ledger.csv').open('w', newline='', encoding='utf-8-sig') as stream:
    writer = csv.DictWriter(stream, fieldnames=list(entries[0]))
    writer.writeheader()
    writer.writerows(entries)
print(dict(sorted(Counter(e['status'] for e in entries).items())))
