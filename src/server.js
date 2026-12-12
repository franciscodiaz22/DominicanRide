const app = require('./app');
const { seedIfEmpty } = require('./seed');

seedIfEmpty();
const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Dominican Ride escuchando en el puerto ${port}`));
