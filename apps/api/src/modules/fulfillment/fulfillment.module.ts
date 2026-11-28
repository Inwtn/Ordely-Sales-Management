import { Module } from '@nestjs/common';
import { AllocationLedger } from './ledger.js';

@Module({ providers: [AllocationLedger], exports: [AllocationLedger] })
export class FulfillmentModule {}
