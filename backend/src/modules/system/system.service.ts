import { Injectable } from '@nestjs/common';

@Injectable()
export class SystemService {
  findAll() {
    return { data: [], message: 'Module System đang được phát triển' };
  }
}
