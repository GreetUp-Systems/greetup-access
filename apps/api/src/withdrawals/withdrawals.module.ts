import { type ApiConfig } from "@access/config";
import { DynamicModule, Module } from "@nestjs/common";

import { ProducersRepository } from "../producers/producers.repository";
import { UsersModule } from "../users/users.module";
import { WithdrawalsController } from "./withdrawals.controller";
import { WithdrawalsRepository } from "./withdrawals.repository";
import { WITHDRAWAL_ASSET, WithdrawalsService } from "./withdrawals.service";

@Module({})
export class WithdrawalsModule {
  static forRoot(config: Pick<ApiConfig, "stellarAssetCode">): DynamicModule {
    return {
      module: WithdrawalsModule,
      imports: [UsersModule],
      controllers: [WithdrawalsController],
      providers: [
        ProducersRepository,
        WithdrawalsRepository,
        WithdrawalsService,
        { provide: WITHDRAWAL_ASSET, useValue: config.stellarAssetCode },
      ],
    };
  }
}
