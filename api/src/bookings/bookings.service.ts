import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateBookingDto } from './dto/create-booking.dto.js';

const MAX_BOOKING_HOURS = 4;

const include = {
  space: { select: { id: true, name: true } },
  user: { select: { id: true, name: true, email: true } },
} as const;

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: number, dto: CreateBookingDto) {
    const start = new Date(dto.startTime);
    const end = new Date(dto.endTime);

    if (end <= start) {
      throw new BadRequestException('End time must be after the start time');
    }
    if (start < new Date()) {
      throw new BadRequestException('You cannot book a time in the past');
    }
    if (end.getTime() - start.getTime() > MAX_BOOKING_HOURS * 60 * 60 * 1000) {
      throw new BadRequestException(`A booking can last at most ${MAX_BOOKING_HOURS} hours`);
    }

    const space = await this.prisma.space.findUnique({ where: { id: dto.spaceId } });
    if (!space) {
      throw new NotFoundException(`Space ${dto.spaceId} not found`);
    }

    try {
      // The check and the insert run in one serializable transaction, so two people booking
      // the same slot at the same moment cannot both succeed.
      return await this.prisma.$transaction(
        async (tx) => {
          // Two time ranges overlap when each one starts before the other ends
          const conflict = await tx.booking.findFirst({
            where: {
              spaceId: dto.spaceId,
              status: 'CONFIRMED',
              startTime: { lt: end },
              endTime: { gt: start },
            },
          });
          if (conflict) {
            throw new ConflictException('This space is already booked for an overlapping time');
          }

          return tx.booking.create({
            data: { spaceId: dto.spaceId, userId, startTime: start, endTime: end },
            include,
          });
        },
        {
          isolationLevel: 'Serializable',
          // The database is remote, so give the transaction time to start and finish
          maxWait: 10_000,
          timeout: 20_000,
        },
      );
    } catch (e) {
      // Postgres aborted one of two simultaneous conflicting transactions
      if ((e as { code?: string }).code === 'P2034') {
        throw new ConflictException('That slot was just taken. Please try another time.');
      }
      throw e;
    }
  }

  findMine(userId: number) {
    return this.prisma.booking.findMany({
      where: { userId },
      orderBy: { startTime: 'desc' },
      include,
    });
  }

  // Librarian view of every booking
  findAll() {
    return this.prisma.booking.findMany({ orderBy: { startTime: 'desc' }, include });
  }

  async cancel(id: number, user: { id: number; role: string }) {
    const booking = await this.prisma.booking.findUnique({ where: { id } });
    if (!booking) {
      throw new NotFoundException(`Booking ${id} not found`);
    }
    if (booking.userId !== user.id && user.role !== 'LIBRARIAN') {
      throw new ForbiddenException('You can only cancel your own bookings');
    }
    if (booking.status === 'CANCELLED') {
      throw new BadRequestException('This booking is already cancelled');
    }
    return this.prisma.booking.update({ where: { id }, data: { status: 'CANCELLED' }, include });
  }
}