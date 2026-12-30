terraform {
  required_providers {
    aws = {
      source                = "hashicorp/aws"
      version               = "6.75.0"
      configuration_aliases = [aws.us-east-1]
    }
  }
}
