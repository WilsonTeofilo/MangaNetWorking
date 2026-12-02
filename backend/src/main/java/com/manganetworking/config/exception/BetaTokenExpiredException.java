package com.manganetworking.config.exception;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ResponseStatus;

@ResponseStatus(HttpStatus.GONE)
public class BetaTokenExpiredException extends RuntimeException {
    public BetaTokenExpiredException(String message) {
        super(message);
    }
}
