Debouncing is a programming practice used to ensure that time-consuming tasks do not fire too often, which can cause performance issues. It limits the rate at which a function gets invoked. A debounced function will only execute after a certain amount of time has passed since it was last called.

Here's a simple implementation using an object literal:

{% code-block language="javascript" %}
const debounce = {
  timerId: null,
  delay: 300,

  execute: function(func, delay) {
    clearTimeout(this.timerId);
    this.delay = delay || this.delay;
    this.timerId = setTimeout(func, this.delay);
  }
};

// Usage example:
function handleResize() {
  console.log('Window resized!');
}

window.addEventListener('resize', () => {
  debounce.execute(handleResize, 500);
});
{% /code-block %}