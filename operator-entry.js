// Routing only. Administrative authorization remains in the scoped server APIs.
export async function signedInDestination(db, fallback='dashboard.html?start') {
  const {data,error}=await db.rpc('bs_control',{action:'status',p:{}});
  // Preserve onboarding/suspended-account handling and older installations.
  if(error&&(['PGRST202','42883'].includes(error.code)||error.message?.includes('CC_DENIED')))return fallback;
  if(error||typeof data?.assigned!=='boolean'||typeof data?.founder!=='boolean')
    throw Object.assign(Error('Account destination unavailable'),{publicMessage:'Could not verify your account destination. Open the dashboard to retry.'});
  return data.assigned&&!data.founder?'control-center.html':fallback;
}
