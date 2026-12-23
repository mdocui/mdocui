Fill out the form below, and optionally subscribe to the newsletter.

{% card title="Contact us" %}
{% form name="contact" %}
{% input name="name" label="Name" placeholder="Your full name" type="text" required=true minLength=2 maxLength=100 /%}
{% input name="email" label="Email" placeholder="you@example.com" type="email" required=true /%}
{% select name="topic" label="Topic" options=["General inquiry","Support","Sales","Feedback"] placeholder="Choose a topic" required=true /%}
{% textarea name="message" label="Message" placeholder="How can we help?" rows=5 required=true minLength=10 maxLength=2000 /%}
{% checkbox name="newsletter" label="Subscribe me to the newsletter" checked=false /%}
{% button action="submit:contact" label="Send message" variant="primary" /%}
{% /form %}
{% /card %}