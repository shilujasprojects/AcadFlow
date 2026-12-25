import dotenv from 'dotenv';
import mongoose from 'mongoose';
import Template from '../models/Template.js';
import User from '../models/User.js';
import { DEFAULT_FLEXIBLE_TEMPLATES } from './defaultTemplatesData.js';

dotenv.config();

async function seed() {
  try {
    const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/acadflow';
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB for seeding flexible academic templates...');

    await Template.deleteMany({});
    await Template.insertMany(DEFAULT_FLEXIBLE_TEMPLATES);
    console.log(`Successfully seeded ${DEFAULT_FLEXIBLE_TEMPLATES.length} flexible academic templates!`);

    const adminEmail = 'admin@acadflow.com';
    const adminPassword = 'admin@123';
    let admin = await User.findOne({ email: adminEmail }).select('+password');

    if (!admin) {
      await User.create({
        name: 'AcadFlow Admin',
        email: adminEmail,
        password: adminPassword,
        role: 'admin',
        educationLevel: 'Postgraduate',
        department: 'Computer Science',
      });
      console.log(`Default admin account created: ${adminEmail} / ${adminPassword}`);
    } else {
      admin.password = adminPassword;
      admin.role = 'admin';
      await admin.save();
      console.log(`Default admin password reset: ${adminEmail} / ${adminPassword}`);
    }

    process.exit(0);
  } catch (error) {
    console.error('Seeding error:', error);
    process.exit(1);
  }
}

seed();
