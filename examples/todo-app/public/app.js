// The browser side: marks a task done without reloading the page
for (const button of document.querySelectorAll('.toggle')) {
  button.addEventListener('click', async () => {
    const response = await fetch('/api/toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: Number(button.dataset.id) }),
    });
    if (!response.ok) return;
    const todo = await response.json();
    button.closest('li').classList.toggle('done', todo.done);
  });
}
