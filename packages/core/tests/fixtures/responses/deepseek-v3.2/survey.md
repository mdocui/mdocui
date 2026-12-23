# Product Feedback Survey

We value your feedback to help us improve our products. Please share your thoughts using the form below—your input is greatly appreciated!

{% form name="feedback" %}
{% callout type="info" %}
All fields are required unless marked optional.
{% /callout %}

{% stack gap="md" %}
{% input name="rating" label="Overall Product Rating" placeholder="Select a rating" type="number" min="1" max="10" required=true /%}

{% select name="category" label="Category" required=true options=["Ease of Use", "Performance", "Features", "Support", "Value", "Other"] placeholder="Choose the category most relevant to your feedback" /%}

{% textarea name="comments" label="Detailed Comments" placeholder="Please share any specific feedback, suggestions, or issues you've encountered (max 500 characters)..." required=true rows="5" maxLength="500" /%}

{% stack direction="horizontal" align="center" gap="sm" %}
{% checkbox name="consent" label="I agree to my anonymous feedback being used to improve the product." required=true /%}
{% badge label="Required" variant="info" /%}
{% /stack %}

{% /stack %}

{% button-group %}
{% button action="submit:feedback" label="Submit Feedback" variant="primary" /%}
{% button action="send" label="Clear Form" variant="outline" /%}
{% /button-group %}
{% /form %}