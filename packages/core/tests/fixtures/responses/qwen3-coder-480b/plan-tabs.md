{% tabs labels=["Free", "Pro", "Team"] %}
  {% tab label="Free" %}
    {% card title="Free Plan" %}
      {% stack gap="md" %}
        <p>Perfect for individuals getting started with note-taking.</p>
        <ul>
          <li>Unlimited notes</li>
          <li>Basic formatting</li>
          <li>Sync across 2 devices</li>
          <li>1 GB storage</li>
        </ul>
        {% button-group %}
          {% button action="send" label="Select Free Plan" variant="outline" /%}
        {% /button-group %}
      {% /stack %}
    {% /card %}
  {% /tab %}

  {% tab label="Pro" %}
    {% card title="Pro Plan" %}
      {% stack gap="md" %}
        <p>Ideal for power users who need advanced features.</p>
        <ul>
          <li>Everything in Free</li>
          <li>Advanced formatting & themes</li>
          <li>Sync across all devices</li>
          <li>10 GB storage</li>
          <li>Offline access</li>
          <li>Priority support</li>
        </ul>
        {% button-group %}
          {% button action="send" label="Select Pro Plan" variant="primary" /%}
        {% /button-group %}
      {% /stack %}
    {% /card %}
  {% /tab %}

  {% tab label="Team" %}
    {% card title="Team Plan" %}
      {% stack gap="md" %}
        <p>Designed for teams to collaborate effectively.</p>
        <ul>
          <li>Everything in Pro</li>
          <li>Shared workspaces</li>
          <li>Real-time collaboration</li>
          <li>Unlimited storage</li>
          <li>Admin controls</li>
          <li>Dedicated account manager</li>
        </ul>
        {% button-group %}
          {% button action="send" label="Select Team Plan" variant="primary" /%}
        {% /button-group %}
      {% /stack %}
    {% /card %}
  {% /tab %}
{% /tabs %}