-- Templates used by auth, sourcing, quotation, and order workflow notifications.

INSERT INTO email_templates (trigger_key, name, subject, body_html)
VALUES
  (
    'buyer_welcome',
    'Buyer Email Verification',
    'Verify your VPS account',
    '<p>Hello {{contactPerson}},</p><p>Please verify your email to access the Buyer Portal:</p><p><a href="{{verificationUrl}}">Verify email address</a></p>'
  ),
  (
    'password_reset',
    'Password Reset',
    'Reset your VPS password',
    '<p>Hello {{fullName}},</p><p>Use the link below to reset your password. This link expires in one hour.</p><p><a href="{{resetUrl}}">Reset password</a></p>'
  ),
  (
    'buyer_approved',
    'Buyer Account Approved',
    'Your VPS buyer account is approved',
    '<p>Hello {{fullName}},</p><p>Your buyer account has been approved. <a href="{{loginUrl}}">Log in to the Buyer Portal</a>.</p>'
  ),
  (
    'quotation_responded',
    'Buyer Quotation Response',
    'Buyer responded to quotation {{quotationNumber}}',
    '<p>The buyer responded to quotation {{quotationNumber}} with status: {{status}}.</p>'
  ),
  (
    'rfq_submitted',
    'New RFQ Notification (VPS Team)',
    'New RFQ Received: {{rfqNumber}}',
    '<p>RFQ {{rfqNumber}} was submitted for {{itemCount}} items.</p>'
  ),
  (
    'custom_sourcing_submitted',
    'Custom Sourcing Request Alert (VPS)',
    'New Custom Sourcing Request: {{requestNumber}}',
    '<p>Custom sourcing request {{requestNumber}} was submitted.</p>'
  )
ON CONFLICT (trigger_key) DO UPDATE
SET name = EXCLUDED.name,
    subject = EXCLUDED.subject,
    body_html = EXCLUDED.body_html,
    updated_at = NOW();
