export class DomainError extends Error {}

export class InvalidEmailError extends DomainError {
  constructor() {
    super('Invalid email');
  }
}

export class EmailAlreadyTakenError extends DomainError {
  constructor() {
    super('Email is already taken');
  }
}

export class InvalidCredentialsError extends DomainError {
  constructor() {
    super('Invalid email or password');
  }
}

export class InvalidRefreshTokenError extends DomainError {
  constructor() {
    super('Invalid refresh token');
  }
}

export class NotAuthenticatedError extends DomainError {
  constructor() {
    super('Not authenticated');
  }
}
