const list = document.querySelector('#messages');
const form = document.querySelector('#say');
const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);

// textContent and setAttribute never treat a message as HTML
socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  const item = document.createElement('li');
  const from = document.createElement('strong');
  from.textContent = message.from;
  item.append(from, ' ');
  if (message.photo) {
    const picture = document.createElement('img');
    picture.setAttribute('src', `/photo?file=${encodeURIComponent(message.photo)}`);
    picture.setAttribute('alt', 'picture');
    item.append(picture);
  } else {
    item.append(message.text);
  }
  list.append(item);
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(form.elements.text.value);
    form.reset();
  }
});
