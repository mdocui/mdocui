Here's a Jinja template that demonstrates looping over a list of users:

{% code-block language="jinja" title="users.html" code='{% for user in users %}
<div class="user-card">
  <h3>{{ user.name }}</h3>
  <p>Email: {{ user.email }}</p>
  <p>Role: {{ user.role }}</p>
</div>
{% else %}
<p>No users found.</p>
{% endfor %}' /%}

This template uses Jinja's `{% for %}` loop construct to iterate over a `users` variable passed to the template. Here's how it works:

{% accordion title="Loop Structure" open=true %}
The basic syntax is `{% for item in iterable %}...{% endfor %}` where:
- `user` is the loop variable, available within the loop body
- `users` is the iterable (list, tuple, etc.) being looped over
- Each iteration renders the HTML block with the current user's data
{% /accordion %}

{% accordion title="Variable Access" %}
Inside the loop, we access each user's attributes using dot notation:
- `{{ user.name }}` displays the user's name
- `{{ user.email }}` shows their email address
- `{{ user.role }}` outputs their role
{% /accordion %}

{% accordion title="Else Clause" %}
The `{% else %}` block executes only if the `users` list is empty or undefined:

{% callout type="info" %}
This provides graceful handling of edge cases without requiring logic in your Python code
{% /callout %}
{% /accordion %}