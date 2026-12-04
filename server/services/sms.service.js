/**
 * Twilio SMS Service (uses Twilio REST API directly without extra SDK dependencies).
 */

export const isSmsConfigured = () => {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_PHONE_NUMBER;
  return Boolean(
    sid &&
      token &&
      from &&
      !sid.includes('placeholder') &&
      !token.includes('placeholder')
  );
};

export const sendSms = async ({ to, body }) => {
  if (!isSmsConfigured()) {
    return {
      success: false,
      message: 'SMS provider is not configured.',
      error: 'Twilio credentials are missing in server environment.',
    };
  }

  if (!to || !body) {
    return {
      success: false,
      message: 'Recipient phone number and message body are required.',
      error: 'Missing SMS parameters.',
    };
  }

  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_PHONE_NUMBER;

  try {
    const auth = Buffer.from(`${sid}:${token}`).toString('base64');
    const params = new URLSearchParams({
      To: to,
      From: from,
      Body: body,
    });

    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      }
    );

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return {
        success: false,
        message: 'Failed to send SMS via Twilio.',
        error: data?.message || `HTTP ${response.status}`,
      };
    }

    return {
      success: true,
      sid: data.sid,
      status: data.status,
    };
  } catch (error) {
    return {
      success: false,
      message: 'SMS transport error.',
      error: error.message,
    };
  }
};

export default { isSmsConfigured, sendSms };
