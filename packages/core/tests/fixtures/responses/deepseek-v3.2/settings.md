I'll create a notification settings interface with toggle switches, a quiet hours selector, and a save button. This will be organized in a clean, user-friendly layout.

{% card title="Notification Settings" variant="elevated" %}

### Manage your notification preferences
Configure how and when you receive notifications from the application.

{% divider /%}

{% stack direction="vertical" gap="lg" %}
## General Notifications
Enable or disable different types of push notifications and alerts.

{% stack direction="vertical" gap="md" %}
{% toggle name="pushNotifications" label="Push Notifications" checked=true /%}
{% toggle name="emailAlerts" label="Email Notifications" checked=true /%}
{% toggle name="smsAlerts" label="SMS Alerts" checked=false /%}
{% toggle name="desktopAlerts" label="Desktop Alerts" checked=true /%}
{% toggle name="soundEnabled" label="Sound for Notifications" checked=false /%}
{% /stack %}

{% divider /%}

## Quiet Hours
Set a time period when you won't be disturbed by notifications.

{% stack direction="vertical" gap="sm" %}
{% select name="quietHoursStart" label="Start Time" options=["12:00 AM","1:00 AM","2:00 AM","3:00 AM","4:00 AM","5:00 AM","6:00 AM","7:00 AM","8:00 AM","9:00 AM","10:00 AM","11:00 AM","12:00 PM","1:00 PM","2:00 PM","3:00 PM","4:00 PM","5:00 PM","6:00 PM","7:00 PM","8:00 PM","9:00 PM","10:00 PM","11:00 PM"] placeholder="Select start time" required=true /%}
{% select name="quietHoursEnd" label="End Time" options=["12:00 AM","1:00 AM","2:00 AM","3:00 AM","4:00 AM","5:00 AM","6:00 AM","7:00 AM","8:00 AM","9:00 AM","10:00 AM","11:00 AM","12:00 PM","1:00 PM","2:00 PM","3:00 PM","4:00 PM","5:00 PM","6:00 PM","7:00 PM","8:00 PM","9:00 PM","10:00 PM","11:00 PM"] placeholder="Select end time" required=true /%}
{% badge label="Notifications will be silenced during quiet hours" variant="info" /%}
{% /stack %}

{% divider /%}

## Additional Options
Fine-tune your notification experience with these advanced settings.

{% stack direction="vertical" gap="md" %}
{% toggle name="urgentOverride" label="Allow urgent notifications during quiet hours" checked=true /%}
{% toggle name="weekendExceptions" label="Disable quiet hours on weekends" checked=false /%}
{% toggle name="vibrationEnabled" label="Vibration alerts" checked=true /%}
{% /stack %}

{% /stack %}

{% stack direction="vertical" gap="md" align="stretch" %}
{% button action="send" label="Save Notification Settings" variant="primary" /%}
{% button action="send" label="Reset to Defaults" variant="outline" /%}
{% /stack %}

{% /card %}

Need to make adjustments to any of these settings? Just toggle the switches, select your preferred quiet hours, and save your preferences.