"use client";

/** Shown instead of the good / bad sections when nobody is signed in (their data lives in the cloud). */
export function SignInNote() {
  return (
    <div className="gb">
      <section className="gb-card">
        <h3>Sign in to use this</h3>
        <p className="gb-sub">Good and bad days are saved to your account, so sign in first.</p>
      </section>
    </div>
  );
}
