import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type DirektorDocument = Direktor & Document;

@Schema()
export class Direktor {
  @Prop({ required: true, unique: true })
  email: string;

  @Prop({ default: '', select: false })
  password: string;

  @Prop({ select: false })
  passwordEncrypted?: string;

  @Prop({ required: true, enum: ['admin', 'direktor'], default: 'direktor' })
  role: 'admin' | 'direktor';

  @Prop({ default: '' })
  fullName: string;

  @Prop({ default: '' })
  schoolName: string;

  @Prop({ default: '' })
  phone: string;

  @Prop({ default: '' })
  region: string;

  @Prop({ default: '' })
  districtOrCity: string;

  @Prop({ unique: true, sparse: true, index: true })
  pin: string;

  @Prop({ default: false, index: true })
  isBlocked: boolean;

  @Prop({ required: true })
  createdAt: string;
}

export const DirektorSchema = SchemaFactory.createForClass(Direktor);