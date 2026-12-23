Here’s a Jinja template that renders an HTML list of users, with a fallback when the collection is empty:

{% code-block language="jinja" title="users.html.jinja" code="<ul>\n{% for user in users %}\n  <li>{{ loop.index }}. {{ user.name }} — {{ user.email }}</li>\n{% else %}\n  <li>No users found.</li>\n{% endfor %}\n</ul>" /%}

### How it works

- **`users`** is an iterable passed to the template, such as a list of dictionaries or objects.
- **The `for` block** runs once for each item, assigning the current item to `user`.
- **`user.name` and `user.email`** output the user’s values. Jinja’s dot notation works with object attributes and, commonly, dictionary keys.
- **`loop.index`** is the current iteration number, starting at **1**.
- **The optional `else` block** runs if `users` is empty, so the page can display “No users found.”
- **`endfor`** marks the end of the loop.

For example, if `users` contains Ada and Grace, the template produces a numbered list with their names and email addresses.