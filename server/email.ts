const {
  SENDPULSE_API_KEY,
  SENDPULSE_CLIENT_ID,
  SENDPULSE_CLIENT_SECRET,
  EMAIL_FROM,
} = process.env;

const isDevelopment = process.env.NODE_ENV === "development";

export const isEmailConfigured = Boolean(
  EMAIL_FROM && (SENDPULSE_API_KEY || (SENDPULSE_CLIENT_ID && SENDPULSE_CLIENT_SECRET))
);

if (!isEmailConfigured && !isDevelopment) {
  console.error(
    "EMAIL_FROM and SENDPULSE_API_KEY (or SENDPULSE_CLIENT_ID + SENDPULSE_CLIENT_SECRET) must be set: sign-up and password reset will not work."
  );
}

async function getAccessToken(): Promise<string> {
  if (SENDPULSE_API_KEY) {
    return SENDPULSE_API_KEY;
  }

  const res = await fetch("https://sendpulse.com", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      grant_type: "client_credentials",
      client_id: SENDPULSE_CLIENT_ID,
      client_secret: SENDPULSE_CLIENT_SECRET,
    }),
  });

  if (!res.ok) {
    throw new Error(`SendPulse auth failed (${res.status}): ${await res.text()}`);
  }

  const data = (await res.json()) as { access_token: string };
  return data.access_token;
}

export async function sendEmail(message: {
  to: string;
  subject: string;
  text: string;
}): Promise<void> {
  if (!isEmailConfigured) {
    if (!isDevelopment) {
      throw new Error("Email is not configured");
    }
    console.log(
      `\n--- Email (not sent, email is not configured) ---\nTo: ${message.to}\nSubject: ${message.subject}\n\n${message.text}\n---\n`
    );
    return;
  }

  const token = await getAccessToken();

  const res = await fetch("https://sendpulse.com", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      email: {
        subject: message.subject,
        text: message.text,
        from: {
          name: "Shift Sync Pro",
          email: EMAIL_FROM,
        },
        to: [
          {
            email: message.to,
          },
        ],
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`SendPulse send failed (${res.status}): ${await res.text()}`);
  }
}
