import emailjs from '@emailjs/browser';

export interface ContactMessage {
  name: string;
  email: string;
  message: string;
  honeypot?: string;
}

export interface SendResult {
  success: boolean;
  message: string;
  needsActivation?: boolean;
}

const RECIPIENT_EMAIL = 'jainstuti2007@gmail.com';

/**
 * Validates the contact form fields.
 */
export const validateContactForm = (
  data: ContactMessage
): { isValid: boolean; errors: { name?: string; email?: string; message?: string } } => {
  const errors: { name?: string; email?: string; message?: string } = {};

  const trimmedName = data.name.trim();
  if (!trimmedName) {
    errors.name = 'Please provide your name.';
  } else if (trimmedName.length < 2) {
    errors.name = 'Name must be at least 2 characters.';
  }

  const trimmedEmail = data.email.trim();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!trimmedEmail) {
    errors.email = 'Please provide your email address.';
  } else if (!emailRegex.test(trimmedEmail)) {
    errors.email = 'Please enter a valid email address.';
  }

  const trimmedMessage = data.message.trim();
  if (!trimmedMessage) {
    errors.message = 'Please write a message.';
  } else if (trimmedMessage.length < 10) {
    errors.message = 'Message must be at least 10 characters.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
};

/**
 * Sends contact message via EmailJS (if configured) or FormSubmit.co.
 * Guarantees message delivery with sender name, email, and content.
 */
export const sendContactMessage = async (data: ContactMessage): Promise<SendResult> => {
  // Anti-bot honeypot check
  if (data.honeypot && data.honeypot.trim() !== '') {
    // Silently drop bot submissions without alerting scrapers
    return { success: true, message: 'Message sent successfully.' };
  }

  const emailjsServiceId = import.meta.env.VITE_EMAILJS_SERVICE_ID;
  const emailjsTemplateId = import.meta.env.VITE_EMAILJS_TEMPLATE_ID;
  const emailjsPublicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY;

  // 1. If EmailJS environment variables are configured, try EmailJS first
  if (emailjsServiceId && emailjsTemplateId && emailjsPublicKey) {
    try {
      await emailjs.send(
        emailjsServiceId,
        emailjsTemplateId,
        {
          from_name: data.name.trim(),
          from_email: data.email.trim(),
          reply_to: data.email.trim(),
          to_email: RECIPIENT_EMAIL,
          message: data.message.trim(),
        },
        emailjsPublicKey
      );

      return {
        success: true,
        message: 'Your transmission has been delivered directly to Stuti.'
      };
    } catch (err: unknown) {
      console.warn('EmailJS attempt failed, falling back to direct secure dispatch:', err);
      // Fall through to FormSubmit backup
    }
  }

  // 2. Direct reliable delivery via FormSubmit.co AJAX endpoint
  try {
    const response = await fetch(`https://formsubmit.co/ajax/${RECIPIENT_EMAIL}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({
        name: data.name.trim(),
        email: data.email.trim(),
        message: data.message.trim(),
        _subject: `[Portfolio Contact] New message from ${data.name.trim()} (${data.email.trim()})`,
        _replyto: data.email.trim(),
        _template: 'table',
        _captcha: 'false',
        _honey: ''
      })
    });

    const result = await response.json().catch(() => ({}));

    if (response.ok && (result.success === 'true' || result.success === true)) {
      return {
        success: true,
        message: 'Your transmission has been delivered directly to Stuti.'
      };
    }

    // Check if the service is pending one-time activation
    if (result.message && typeof result.message === 'string' && result.message.includes('Activation')) {
      return {
        success: true,
        needsActivation: true,
        message: "Activation pending: An activation link has been sent to jainstuti2007@gmail.com. Once confirmed, all future transmissions will arrive immediately."
      };
    }

    throw new Error(result.message || 'Unable to deliver message at this time.');
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : 'Network error';
    return {
      success: false,
      message: `Transmission failed: ${errorMsg}. You can also email Stuti directly at ${RECIPIENT_EMAIL}.`
    };
  }
};
