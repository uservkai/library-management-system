import { IsIn } from 'class-validator';

export class UpdateBorrowRequestDto {
  @IsIn(['APPROVED', 'REJECTED', 'RETURNED'])
  status!: 'APPROVED' | 'REJECTED' | 'RETURNED';
}
