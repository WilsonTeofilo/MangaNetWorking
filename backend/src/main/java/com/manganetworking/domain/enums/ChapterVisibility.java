package com.manganetworking.domain.enums;

public enum ChapterVisibility {
    PRIVATE,
    PUBLISHED;

    public boolean isPublic() {
        return this == PUBLISHED;
    }
}
