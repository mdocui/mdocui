{% form name="feedback" %}
{% stack gap="md" %}
{% select 
  name="rating" 
  label="Overall Rating" 
  options=["1 - Poor", "2", "3", "4", "5", "6", "7", "8", "9", "10 - Excellent"]
  placeholder="Select a rating"
  required=true
/%}

{% textarea 
  name="comments" 
  label="Additional Comments" 
  placeholder="Please share your detailed feedback..." 
  rows=4
  maxLength=500
/%}

{% checkbox 
  name="consent" 
  label="I agree to submit this feedback" 
  required=true
/%}

{% button 
  action="submit:feedback" 
  label="Submit Feedback" 
  variant="primary"
/%}
{% /stack %}
{% /form %}