const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { onCall, HttpsError } = require("firebase-functions/v2/https");

initializeApp();

/**
 * Grants Attachment Kenya access only after a signed-in user explicitly
 * completes the Attachment Kenya registration flow.
 *
 * Do not call this automatically on every Firebase Auth sign-in or from an
 * Auth onCreate trigger: the Firebase project is shared with other apps.
 */
exports.activateAttachmentKenyaAccount = onCall(
  { region: "europe-west1", cors: ["https://attacmentkenya.vercel.app", "https://attacmentkenya-git-main-enemind.vercel.app"] },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Sign in before registering.");
    }

    const fullName =
      typeof request.data?.fullName === "string"
        ? request.data.fullName.trim()
        : "";
    const acceptedTerms = request.data?.acceptedTerms === true;

    if (fullName.length < 2 || fullName.length > 120) {
      throw new HttpsError(
        "invalid-argument",
        "Enter your full name (2–120 characters)."
      );
    }

    if (!acceptedTerms) {
      throw new HttpsError(
        "failed-precondition",
        "You must accept the Attachment Kenya terms to register."
      );
    }

    const uid = request.auth.uid;
    const user = await getAuth().getUser(uid);

    if (!user.email || !user.emailVerified) {
      throw new HttpsError(
        "failed-precondition",
        "Verify your email address before registering."
      );
    }

    // Preserve claims used by other services in the shared Firebase project.
    const existingClaims = user.customClaims || {};
    await getAuth().setCustomUserClaims(uid, {
      ...existingClaims,
      role: "authenticated",
      attachment_kenya_access: true,
    });

    return {
      success: true,
      message: "Attachment Kenya registration access activated.",
    };
  }
);
