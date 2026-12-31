/** Why a login was refused. The server sends the code, never the text to show. */
export const SIGN_IN_ERRORS = {
  PLAN_ENDED:
    "Your shop's plan has ended. Ask your shop's admin to log in and renew it.",
  ORG_OFF: "This shop's account is switched off. Please contact us.",
  ACCOUNT_OFF: "Your login is switched off. Ask your shop's admin.",
  GOOGLE_ONLY: "Your shop uses Google to log in. Go back and choose Google.",
  NETWORK: "Your shop does not allow logins from this network.",
  DISTRIBUTOR: "This login is for the Distributor App.",
  CHALLENGE_ENDED: "That took too long. Continue with Google again.",
};
