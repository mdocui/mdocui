{% card title="Notification Settings" %}
Configure how and when you receive notifications.

{% form name="notificationSettings" %}
{% stack gap="md" %}

{% toggle name="emailEnabled" label="Email Notifications" checked=true /%}
{% toggle name="pushEnabled" label="Push Notifications" checked=true /%}
{% toggle name="smsEnabled" label="SMS Notifications" checked=false /%}

{% divider /%}

{% input 
  name="quietHours" 
  label="Quiet Hours" 
  placeholder="e.g., 22:00-07:00" 
  pattern="([0-1]?[0-9]|2[0-3]):[0-5][0-9]-([0-1]?[0-9]|2[0-3]):[0-5][0-9]" 
  title="Format: HH:MM-HH:MM (24-hour format)" 
/%}

{% button 
  action="submit:notificationSettings" 
  label="Save Preferences" 
  variant="primary" 
/%}
{% /stack %}
{% /form %}

{% /card %}