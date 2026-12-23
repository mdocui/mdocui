Here's a contact form with all the requested fields:

{% form name="contact" action="submit:contact" %}
{% stack gap="md" %}
{% input name="name" label="Name" placeholder="Your full name" required=true /%}
{% input name="email" label="Email" type="email" placeholder="your.email@example.com" required=true /%}
{% select name="topic" label="Topic" options=["General Inquiry", "Support", "Feedback", "Partnership"] placeholder="Select a topic" required=true /%}
{% textarea name="message" label="Message" placeholder="How can we help you?" rows=4 required=true /%}
{% checkbox name="newsletter" label="Subscribe to our newsletter" checked=true /%}
{% button action="submit:contact" label="Send Message" variant="primary" /%}
{% /stack %}
{% /form %}