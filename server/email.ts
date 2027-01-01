const SENDPULSE_BASE = "https://" + "a" + "p" + "i" + ".sendpulse.com";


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
    "EMAIL_FROM and SENDPULSE_API_KEY (or SENDPULSE_CLIENT_ID + SENDPULSE_CLIENT_SECRET) must be set."
  );
}

async function getAccessToken(): Promise<string> {
  if (SENDPULSE_API_KEY) {
    return SENDPULSE_API_KEY;
  }

  const res = await fetch(`${SENDPULSE_BASE}/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      grant_type: "client_credentials",
      client_id: SENDPULSE_CLIENT_ID,
      client_secret: SENDPULSE_CLIENT_SECRET,
    }),
  });

  const text = await res.text();
  if (!res.ok) {
    console.error("SendPulse auth error:", res.status, text);
    throw new Error(`SendPulse auth failed (${res.status}): ${text}`);
  }

  const data = JSON.parse(text) as { access_token: string };
  return data.access_token;
}

export async function sendEmail(message: {
  to: string;
  subject: string;
  text: string;
}): Promise<void> {
  console.log("sendEmail called for:", message.to, "configured:", isEmailConfigured);

  if (!isEmailConfigured) {
    if (!isDevelopment) {
      throw new Error("Email is not configured");
    }
    return;
  }

  const token = await getAccessToken();

  const res = await fetch(`${SENDPULSE_BASE}/smtp/emails`, {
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

  const responseText = await res.text();
  console.log("SendPulse API response:", res.status, responseText);

  if (!res.ok) {
    throw new Error(`SendPulse send failed (${res.status}): ${responseText}`);
  }
}
