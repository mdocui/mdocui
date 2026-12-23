Here's a contact form with all the fields you requested:

Before you fill out the form, please note that your information will only be used to respond to your inquiry and, if you opt-in, for our newsletter communications.

{% form name="contact" %}
{% stack %}
{% grid cols=2 gap="md" %}
{% input name="name" label="Name" placeholder="Your full name" required=true /%}
{% input name="email" label="Email" type="email" placeholder="your.email@example.com" required=true /%}
{% /grid %}

{% select name="topic" label="Topic" options=["General Inquiry", "Support Request", "Technical Issue", "Partnership", "Feedback", "Other"] placeholder="Select a topic..." required=true /%}

{% textarea name="message" label="Message" placeholder="Please provide details about your inquiry..." rows=4 required=true minLength=10 /%}

{% toggle name="newsletter" label="Subscribe to our newsletter" checked=false /%}

{% callout type="info" title="Newsletter Details" %}
Our newsletter includes product updates, company announcements, and helpful tips. You can unsubscribe at any time.
{% /callout %}

{% button-group %}
{% button action="send" label="Submit Contact Form" variant="primary" /%}
{% button action="send" label="Clear Form" variant="outline" /%}
{% /button-group %}
{% /stack %}
{% /form %}