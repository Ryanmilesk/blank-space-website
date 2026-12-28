import {createHandler,readiness} from './handler.mjs';
const env=(name:string)=>Deno.env.get(name);
// Configuration booleans only: no credentials, prompts, member data or provider output.
console.info('ask_talia_config_v1 '+JSON.stringify(readiness(env).checks));
Deno.serve(createHandler(env));
