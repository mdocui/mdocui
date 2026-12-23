A Jinja template with a `{% for %}` loop lets you iterate over data to generate repeated portions of HTML or text dynamically. Here’s a template that loops over a list of users and builds a simple table.

```jinja
<!DOCTYPE html>
<html>
<head>
    <title>User Directory</title>
</head>
<body>
    <h1>Active Users</h1>
    
    {% if users %}
        <table border="1">
            <thead>
                <tr>
                    <th>ID</th>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Status</th>
                </tr>
            </thead>
            <tbody>
                {% for user in users %}
                <tr>
                    <td>{{ user.id }}</td>
                    <td>{{ user.name }}</td>
                    <td>{{ user.email }}</td>
                    <td>
                        {% if user.is_active %}
                            <span style="color: green;">Active</span>
                        {% else %}
                            <span style="color: red;">Inactive</span>
                        {% endif %}
                    </td>
                </tr>
                {% endfor %}
            </tbody>
        </table>
        
        <p>Total users: {{ users|length }}</p>
        
    {% else %}
        <p>No users found.</p>
    {% endif %}
</body>
</html>
```

Now, let's break down the key parts of this template and explain how the loop works.

## Explanation of the Template Structure

1.  **The `{% if users %}` Block (Line 9):**
    *   This is a conditional check. Before attempting to loop, the template checks if the `users` variable exists and is not empty (in Jinja, an empty list evaluates to `False`).
    *   If `users` is empty, it jumps to the `{% else %}` clause (Line 34) and displays "No users found."

2.  **The `{% for user in users %}` Loop (Line 15):**
    *   This is the start of the loop block. It tells Jinja to iterate over the `users` list. For each iteration, the current item is assigned to the variable `user`.
    *   The loop body (everything indented inside) is repeated for each user in the list.

3.  **Loop Variables Output with `{{ ... }}` (Lines 17-19):**
    *   Inside the loop, you use double curly braces `{{ ... }}` to output the value of variables.
    *   `{{ user.id }}`, `{{ user.name }}`, and `{{ user.email }}` access properties of the current `user` object from the list.

4.  **Nesting a Conditional within the Loop (Lines 20-26):**
    *   You can use other control structures inside a loop. Here, an `{% if %}` checks the user's `is_active` property to display different HTML (colored text) based on the status.

5.  **The `{% endfor %}` Tag (Line 27):**
    *   This tag is required to mark the end of the loop's body. Everything between `{% for ... %}` and `{% endfor %}` is repeated.

6.  **Using a Filter: `{{ users|length }}` (Line 31):**
    *   After the loop, the template uses the `length` filter to get the total number of items in the `users` list. Filters are applied with a pipe (`|`) and modify the output of a variable.

## How the Data Would Look

For this template to render, your backend (e.g., Flask, Django) would pass a `users` list like this:

```python
users = [
    {"id": 1, "name": "Alex Chen", "email": "alex@example.com", "is_active": True},
    {"id": 2, "name": "Sam Rivera", "email": "sam@example.com", "is_active": False},
    {"id": 3, "name": "Jordan Lee", "email": "jordan@example.com", "is_active": True},
]
```

## Key Takeaways

*   **Dynamic:** A single template block generates all rows of the table automatically. Adding a new user to the data list automatically creates a new row.
*   **Logic and Presentation:** Jinja mixes simple logic (`for`, `if`) with your HTML, keeping the presentation logic separate from your main application code.
*   **Readable:** The template syntax is clean and easy to understand, mirroring Python-like control structures.

{% callout type="info" title="Template Context" %}
Remember, for this template to work, the `users` variable must be provided in the **context** when the template is rendered. In a web framework, you would pass this data from your view function.
{% /callout %}

{% card title="Try It Yourself" %}
You can experiment with this concept using the template below. The form simulates providing the data context.

{% form name="userDemo" %}
{% textarea name="userData" label="Paste user data (JSON format)" rows="6" %}
[
  {"id": 10, "name": "Taylor Kim", "email": "taylor@test.com", "is_active": true},
  {"id": 11, "name": "Casey Smith", "email": "casey@test.com", "is_active": false}
]
{% /textarea %}

{% button action="send" label="Render Template with This Data" variant="primary" /%}
{% /form %}

{% /card %}