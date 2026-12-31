import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { handleJudge } from "./judge.ts";

serve((request) => handleJudge(request));
