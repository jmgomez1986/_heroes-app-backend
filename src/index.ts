import 'dotenv/config';
import { bold, cyan } from 'colors/safe';
import { app } from './server';
import { connectDB } from './config/db';

const port = process.env.PORT || 4000;

connectDB();

app.listen(port, () => {
  console.log(cyan(bold(`Server is running on port ${port}`)));
});
