import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateBorrowRequestDto } from './dto/create-borrow-request.dto.js';
import { UpdateBorrowRequestDto } from './dto/update-borrow-request.dto.js';
import { calculateFine } from './fine-calculator.js';

const LOAN_PERIOD_DAYS = 14;
const FINE_RATE_PER_DAY = 0.5;
const DAY_MS = 24 * 60 * 60 * 1000;

const STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'RETURNED'] as const;
type Status = (typeof STATUSES)[number];

// Which status changes are allowed
const TRANSITIONS: Record<Status, Status[]> = {
  PENDING: ['APPROVED', 'REJECTED'],
  APPROVED: ['RETURNED'],
  REJECTED: [],
  RETURNED: [],
};

const include = {
  book: { select: { id: true, title: true, author: true } },
  user: { select: { id: true, name: true, email: true } },
} as const;

@Injectable()
export class BorrowRequestsService {
  constructor(private readonly prisma: PrismaService) {}

  // One request per book in the reading list
  async create(userId: number, dto: CreateBorrowRequestDto) {
    const bookIds = [...new Set(dto.bookIds)];

    const books = await this.prisma.book.findMany({
      where: { id: { in: bookIds } },
      select: { id: true },
    });
    if (books.length !== bookIds.length) {
      const found = new Set(books.map((b) => b.id));
      const missing = bookIds.filter((id) => !found.has(id));
      throw new NotFoundException(`Book(s) not found: ${missing.join(', ')}`);
    }

    const open = await this.prisma.borrowRequest.findMany({
      where: { userId, bookId: { in: bookIds }, status: { in: ['PENDING', 'APPROVED'] } },
      select: { bookId: true },
    });
    if (open.length > 0) {
      throw new ConflictException(
        `You already have an open request for book(s): ${open.map((r) => r.bookId).join(', ')}`,
      );
    }

    return this.prisma.$transaction(
      bookIds.map((bookId) => this.prisma.borrowRequest.create({ data: { userId, bookId }, include })),
    );
  }

  findMine(userId: number) {
    return this.prisma.borrowRequest.findMany({
      where: { userId },
      orderBy: { requestedAt: 'desc' },
      include,
    });
  }

  // Librarian view, optionally filtered by ?status=
  findAll(status?: string) {
    if (status !== undefined && !STATUSES.includes(status as Status)) {
      throw new BadRequestException(`status must be one of: ${STATUSES.join(', ')}`);
    }
    return this.prisma.borrowRequest.findMany({
      where: status ? { status: status as Status } : {},
      orderBy: { requestedAt: 'desc' },
      include,
    });
  }

  async update(id: number, dto: UpdateBorrowRequestDto) {
    const request = await this.prisma.borrowRequest.findUnique({
      where: { id },
      include: { book: { select: { totalCopies: true } } },
    });
    if (!request) {
      throw new NotFoundException(`Borrow request ${id} not found`);
    }

    if (!TRANSITIONS[request.status].includes(dto.status)) {
      throw new BadRequestException(`Cannot change a ${request.status} request to ${dto.status}`);
    }

    const now = new Date();
    let data: Prisma.BorrowRequestUpdateInput;

    if (dto.status === 'APPROVED') {
      const checkedOut = await this.prisma.borrowRequest.count({
        where: { bookId: request.bookId, status: 'APPROVED' },
      });
      if (checkedOut >= request.book.totalCopies) {
        throw new ConflictException('No copies of this book are currently available');
      }
      data = { status: 'APPROVED', dueDate: new Date(now.getTime() + LOAN_PERIOD_DAYS * DAY_MS) };
    } else if (dto.status === 'RETURNED') {
      // Late returns are fined automatically
      data = {
        status: 'RETURNED',
        returnedAt: now,
        fineAmount: calculateFine(request.dueDate ?? now, now, FINE_RATE_PER_DAY),
      };
    } else {
      data = { status: 'REJECTED' };
    }

    return this.prisma.borrowRequest.update({ where: { id }, data, include });
  }
}
