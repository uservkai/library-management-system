import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { BookingsService } from './bookings.service.js';
import { CreateBookingDto } from './dto/create-booking.dto.js';

type AuthedRequest = { user: { id: number; role: string } };

@UseGuards(JwtAuthGuard)
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  create(@Req() req: AuthedRequest, @Body() dto: CreateBookingDto) {
    return this.bookingsService.create(req.user.id, dto);
  }

  // Must stay above ':id' routes so "mine" is not read as an id
  @Get('mine')
  findMine(@Req() req: AuthedRequest) {
    return this.bookingsService.findMine(req.user.id);
  }

  @UseGuards(RolesGuard)
  @Roles('LIBRARIAN')
  @Get()
  findAll() {
    return this.bookingsService.findAll();
  }

  // The owner or a librarian
  @Patch(':id/cancel')
  cancel(@Param('id', ParseIntPipe) id: number, @Req() req: AuthedRequest) {
    return this.bookingsService.cancel(id, req.user);
  }
}
