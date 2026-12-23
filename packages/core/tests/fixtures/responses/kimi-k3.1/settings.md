Choose which notifications you receive and set quiet hours for uninterrupted time.

{% card title="Notification settings" variant="elevated" %}
{% form name="notification-settings" action="submit:notification-settings" %}
{% stack direction="vertical" gap="lg" %}
{% stack direction="vertical" gap="sm" %}
**Delivery channels**
{% toggle name="push_notifications" label="Push notifications" checked=true /%}
{% toggle name="email_notifications" label="Email notifications" checked=true /%}
{% toggle name="sms_notifications" label="SMS notifications" checked=false /%}
{% /stack %}

{% divider /%}

{% stack direction="vertical" gap="sm" %}
**Notification types**
{% toggle name="mentions" label="Mentions and replies" checked=true /%}
{% toggle name="activity_updates" label="Activity and project updates" checked=true /%}
{% toggle name="product_news" label="Product news and tips" checked=false /%}
{% /stack %}

{% divider /%}

{% stack direction="vertical" gap="md" %}
{% stack direction="vertical" gap="sm" %}
**Quiet hours**

Pause non-urgent notifications during this period. Use 24-hour time.
{% /stack %}
{% toggle name="quiet_hours_enabled" label="Enable quiet hours" checked=true /%}
{% grid cols=2 gap="md" %}
{% input name="quiet_hours_start" label="Starts" placeholder="22:00" type="text" required=true pattern="^([01][0-9]|2[0-3]):[0-5][0-9]$" /%}
{% input name="quiet_hours_end" label="Ends" placeholder="07:00" type="text" required=true pattern="^([01][0-9]|2[0-3]):[0-5][0-9]$" /%}
{% /grid %}
{% select name="timezone" label="Time zone" options=["Device local time","UTC","America/New_York","America/Los_Angeles","Europe/London","Asia/Tokyo"] placeholder="Select a time zone" required=true /%}
{% /stack %}

{% stack direction="vertical" align="end" %}
{% button action="submit:notification-settings" label="Save settings" variant="primary" /%}
{% /stack %}
{% /stack %}
{% /form %}
{% /card %}