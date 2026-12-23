Here’s a product feedback survey with a rating choice, recommendation score, comments limited to 500 characters, and a consent checkbox.

{% card title="Product feedback survey" %}
{% form name="product-feedback" %}
{% select name="rating" label="How would you rate your experience?" options=["Excellent", "Good", "Fair", "Poor"] placeholder="Choose a rating" required=true /%}
{% input name="recommendation_score" label="How likely are you to recommend this product? (1–10)" type="number" min=1 max=10 step=1 required=true /%}
{% textarea name="comments" label="Additional comments" placeholder="Tell us what worked well and what could be improved…" rows=6 maxLength=500 /%}
{% checkbox name="consent" label="I consent to my feedback being used to improve the product." checked=false /%}
{% button action="submit:product-feedback" label="Submit feedback" variant="primary" /%}
{% /form %}
{% /card %}