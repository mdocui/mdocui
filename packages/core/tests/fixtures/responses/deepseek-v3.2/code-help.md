Debouncing is a programming technique that ensures a function doesn’t execute until after a certain period of inactivity. This is especially useful for performance optimization in scenarios like handling user input (search boxes, form autosave, window resizing, or scroll events), where you don't want to run expensive operations on every single keystroke or pixel change.

The core idea is to **set a timer** when the function is called. If the function is called again before the timer finishes, the previous timer is reset. Only after the full delay has passed without a new call does the original function finally execute.

### Key Use Cases
- **Search Input:** Wait until the user stops typing before fetching search results.
- **Window Resize:** Delay recalculating layouts until resizing finishes.
- **Auto-save:** Save data a few seconds after the last edit.
- **Button Clicks:** Prevent accidental double-submission.

## Basic Debounce Implementation in JavaScript

Here’s a straightforward, reusable debounce function implemented as an object literal. This approach wraps your target function and returns a new, debounced version.

{% code-block language="javascript" title="debounce.js" code=`// debounce.js
const debounce = {
  /**
   * Creates a debounced version of a function.
   * @param {Function} fn - The function to debounce.
   * @param {number} delay - Delay in milliseconds.
   * @return {Function} The debounced function.
   */
  create(fn, delay) {
    let timeoutId;
    const context = this;

    return function(...args) {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        fn.apply(context, args);
      }, delay);
    };
  }
};

// Example usage:
const expensiveApiCall = (query) => {
  console.log(\`Fetching results for "\${query}"...\`);
};

const debouncedSearch = debounce.create(expensiveApiCall, 300);

// Simulating rapid input
debouncedSearch('h');
debouncedSearch('he');
debouncedSearch('hel');
debouncedSearch('hell');
debouncedSearch('hello');
// Only the last call executes after 300ms of inactivity:
// Output: Fetching results for "hello"...` /%}

**How it works:**
1.  The `debounce.create` method stores a `timeoutId` in its closure.
2.  Each time you call the returned function, it clears the previous timer.
3.  It sets a new timer `setTimeout` that will call the original function after the `delay`.
4.  If you call it again before the timer completes, step 2 repeats, resetting the countdown.

### Immediate Execution Option
Sometimes you might want the function to execute **immediately on the first call**, then ignore subsequent calls until the debounce period passes (useful for preventing button double-clicks). This is often called a "leading edge" debounce.

{% code-block language="javascript" title="debounce-leading.js" code=`const debounceLeading = {
  create(fn, delay, immediate = false) {
    let timeoutId;
    const context = this;

    return function(...args) {
      const callNow = immediate && !timeoutId;

      clearTimeout(timeoutId);

      if (callNow) {
        fn.apply(context, args);
      }

      timeoutId = setTimeout(() => {
        if (!immediate) {
          fn.apply(context, args);
        }
        timeoutId = null; // Reset for next immediate call
      }, delay);
    };
  }
};

// Example: Prevent double-submit on a button
const submitForm = () => console.log('Form submitted!');
const safeSubmit = debounceLeading.create(submitForm, 1000, true);

// Clicking rapidly will only log 'Form submitted!' once, immediately.
safeSubmit();
safeSubmit(); // Ignored` /%}

### Interaction Example: Live Search Input

{% form name="search" %}
{% input name="query" label="Search" placeholder="Type to search..." %}
{% /form %}

{% code-block language="javascript" title="Using in a real input" code=`// Attach to an input field
const searchInput = document.getElementById('search-query');
const fetchResults = (query) => {
  // Simulate API call
  console.log(\`Searching for: \${query}\`);
};

const debouncedFetch = debounce.create(fetchResults, 400);

searchInput.addEventListener('input', (event) => {
  debouncedFetch(event.target.value);
});` /%}

{% callout type="info" title="Key Takeaways" %}
- **Debouncing delays function execution** until after a period of inactivity.
- It prevents excessive, rapid calls from overloading your application.
- **Use it for:** input events, window resizing, autosave, and scroll handlers.
- **Alternative:** For different needs, consider *throttling* (ensures execution at most once per period) instead.
{% /callout %}

Try generating a debounced version of a function:

{% form name="debounceForm" %}
{% input name="functionName" label="Original function name" placeholder="e.g., saveData" %}
{% input name="delay" label="Delay (ms)" type="number" placeholder="300" %}
{% toggle name="immediate" label="Immediate first call?" %}
{% button action="submit:debounceForm" label="Generate debounced function" variant="primary" /%}
{% /form %}