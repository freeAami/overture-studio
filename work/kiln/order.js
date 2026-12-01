const order = document.querySelector('.order-card');
order.addEventListener('submit', event => {
  event.preventDefault();
  const drink = order.elements.drink.value.split(' · ')[0];
  order.querySelector('.pickup').textContent = drink + ' would be ready in about 4 minutes at Alder St.';
});
