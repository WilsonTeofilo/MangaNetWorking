package com.manganetworking.config.exception;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ResponseStatus;

@ResponseStatus(HttpStatus.UNPROCESSABLE_ENTITY)
public class StoryBibleLimitExceededException extends RuntimeException {
    public StoryBibleLimitExceededException(String message) {
        super(message);
    }
}
