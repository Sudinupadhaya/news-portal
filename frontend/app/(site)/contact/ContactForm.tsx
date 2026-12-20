"use client";

import { FormEvent, useState } from "react";
import { CheckCircle2, CircleAlert } from "lucide-react";

export function ContactForm({ subject }: { subject?: string }) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [isError, setIsError] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    setIsError(false);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          subject: form.get("subject"),
          message: form.get("message"),
        }),
      });
      if (!response.ok) throw new Error(`Contact form failed: ${response.status}`);
      formElement.reset();
      setNotice("तपाईंको सन्देश सम्पादकीय टोलीलाई पुग्यो। धन्यवाद।");
    } catch {
      setIsError(true);
      setNotice("सन्देश पठाउन सकिएन। विवरण जाँचेर फेरि प्रयास गर्नुहोस्।");
    } finally {
      setBusy(false);
    }
  }

  return (
      <section className="contact-layout">
        <div>
          <h1 className="page-title">सम्पर्क</h1>
          <p>तथ्यमा गल्ती, स्रोतको समस्या, समाचार सुझाव वा अन्य प्रश्न भए लेख्नुहोस्।</p>
          <p>तपाईंको सन्देश सार्वजनिक हुँदैन र इमेल जवाफ दिन मात्र प्रयोग हुन्छ।</p>
        </div>

        <form className="contact-form" onSubmit={submit}>
          <label htmlFor="contact-name">नाम</label>
          <input id="contact-name" name="name" minLength={2} maxLength={100} required />

          <label htmlFor="contact-email">इमेल</label>
          <input id="contact-email" name="email" type="email" maxLength={254} required />

          <label htmlFor="contact-subject">विषय</label>
          <input id="contact-subject" name="subject" defaultValue={subject} minLength={3} maxLength={150} required />

          <label htmlFor="contact-message">सन्देश</label>
          <textarea
            id="contact-message"
            name="message"
            minLength={10}
            maxLength={3000}
            rows={7}
            required
          />

          <button type="submit" className="button" disabled={busy}>
            {busy ? "पठाइँदै…" : "सन्देश पठाउनुहोस्"}
          </button>

          {notice && (
            <p className={`contact-notice ${isError ? "is-error" : ""}`} role={isError ? "alert" : "status"}>
              {isError ? <CircleAlert size={18} /> : <CheckCircle2 size={18} />}
              {notice}
            </p>
          )}
        </form>
      </section>
  );
}
