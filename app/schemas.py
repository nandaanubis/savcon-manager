from typing import Literal, Optional

from pydantic import BaseModel, Field


class LoginIn(BaseModel):
    username: str
    password: str


class PasswordChangeIn(BaseModel):
    old_password: str
    new_password: str = Field(min_length=4)


class UserIn(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=4)
    role: Literal["admin", "user"] = "user"


class GroupIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str = ""


class DeviceIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    host: str = Field(min_length=1, max_length=255)
    port: int = Field(default=22, ge=1, le=65535)
    device_type: Literal["mikrotik", "cisco", "dell_ftos", "alcatel"] = "mikrotik"
    connection: Literal["ssh", "telnet"] = "ssh"
    username: str = Field(min_length=1, max_length=120)
    password: str = ""
    group_id: Optional[int] = None
    retention: int = Field(default=5, ge=1, le=10)
    storage_mode: Literal["local", "email", "gdrive", "sftp", "all"] = "local"
    enabled: int = Field(default=1, ge=0, le=1)
    export_sensitive: int = Field(default=1, ge=0, le=1)
    notes: str = ""
    copy_password_from: Optional[int] = None


class BackgroundIn(BaseModel):
    value: str = "aurora"


class SettingsIn(BaseModel):
    values: dict[str, str]


class BackupRunIn(BaseModel):
    device_ids: Optional[list[int]] = None
    group_id: Optional[int] = None


class BackupSyncIn(BaseModel):
    backend: Literal["all", "gdrive", "sftp", "email"] = "all"


class GdriveCompleteIn(BaseModel):
    callback_url: str = Field(min_length=1, max_length=2048)
