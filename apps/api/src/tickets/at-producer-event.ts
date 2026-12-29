import { ProducerContextNotFoundError } from "@access/database";
import { NotFoundException } from "@nestjs/common";

import { type AuthenticatedPrincipal } from "../auth/auth.types";
import { EventNotFoundError } from "../events/events.repository";
import { type UsersRepository } from "../users/users.repository";

/** Runs something of a producer's event for the signed-in account, or says what is missing. */
export async function atProducerEvent<T>(
  users: UsersRepository,
  principal: AuthenticatedPrincipal,
  run: (userId: string) => Promise<T>,
): Promise<T> {
  const user = await users.findByPrivyUserId(principal.privyUserId);
  if (user === null || user.wallet === null) {
    throw new NotFoundException({
      code: "account_not_bootstrapped",
      message: "The authenticated account has not been bootstrapped.",
    });
  }
  try {
    return await run(user.id);
  } catch (error) {
    if (error instanceof ProducerContextNotFoundError) {
      throw new NotFoundException({
        code: "producer_not_found",
        message: "The authenticated account does not have a producer profile.",
      });
    }
    if (error instanceof EventNotFoundError) {
      throw new NotFoundException({
        code: "event_not_found",
        message: "The event does not exist.",
      });
    }
    throw error;
  }
}
