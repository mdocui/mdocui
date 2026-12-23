**Debouncing** delays a function until a specified amount of time has passed without it being called again. Each new call cancels the previous timer, so the function runs only once after the activity stops. This is useful for search inputs, window resizing, and autosave features.

{% code-block language="javascript" title="debounce.js" code="function debounce(callback, delay) {
  let timerId;

  return function (...args) {
    // Cancel the previously scheduled invocation.
    clearTimeout(timerId);

    // Schedule a new invocation after the latest call.
    timerId = setTimeout(() => {
      callback.apply(this, args);
    }, delay);
  };
}

const searchOptions = {
  delay: 400,
  eventName: 'input',
  selector: '#search'
};

const searchInput = document.querySelector(searchOptions.selector);

const handleSearch = debounce((event) => {
  console.log('Searching for:', event.target.value);
}, searchOptions.delay);

searchInput.addEventListener(searchOptions.eventName, handleSearch);" /%}

In this example:

- `timerId` is preserved in a closure shared by every call to `handleSearch`.
- `clearTimeout(timerId)` cancels the pending search whenever another input event arrives.
- `setTimeout()` schedules the callback to run **400 ms after the last keystroke**.
- `callback.apply(this, args)` preserves the caller’s context and forwards any arguments.
- The `searchOptions` object literal keeps the quoted selector, event name, and delay together.

This is a **trailing-edge debounce**: the callback runs after activity stops. Reuse the same debounced function—creating a new one for every event would give each event its own timer and defeat the purpose.